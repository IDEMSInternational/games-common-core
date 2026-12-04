/*
 * latin-reference.c: prints results of the ORIGINAL C latin.c and
 * matching.c (Simon Tatham's Portable Puzzle Collection), so that the
 * shared TypeScript ports can be checked against them.
 *
 * Usage: latin-reference <seed> [<seed> ...]
 * Output: tab-separated lines, for each seed:
 *   square  <o> <seed> <square>
 *       latin_generate(o) for o = 1..9, from a fresh random_new(seed);
 *   solve   <o> <seed> <maxdiff> <result> <puzzle> <grid>
 *       puzzles made from that square, solved by latin_solver with
 *       levels simple 0, set 0 1, set 1 2, forcing 3, recursive 4, and
 *       no game rules, at each maxdiff 0..4: the square with a third,
 *       a half and two thirds of its squares emptied (in an order
 *       shuffled with the same random state), and the square emptied
 *       square by square in that order while it stays solvable at
 *       difficulty 1, 2 and 3 (as the games' generators do);
 *   match   <nl> <nr> <seed> <count> <left> <witness> <rcount> <rleft>
 *       a random bipartite graph (each edge present unless
 *       random_upto(rs, 3) == 0, left vertex by left vertex), matched
 *       without randomness (with its witness), then with the same
 *       random state.
 * Grids and lists are written as numbers separated by commas.
 */

#include <stdio.h>
#include <string.h>

#include "puzzles.h"
#include "latin.h"
#include "matching.h"

static void print_list(const int *v, int n)
{
    int i;
    for (i = 0; i < n; i++)
        printf("%s%d", i ? "," : "", v[i]);
}

static void print_digits(const digit *v, int n)
{
    int i;
    for (i = 0; i < n; i++)
        printf("%s%d", i ? "," : "", v[i]);
}

static void squares(const char *seed)
{
    usersolver_t solvers[5] = { NULL, NULL, NULL, NULL, NULL };
    int o;

    for (o = 1; o <= 9; o++) {
        random_state *rs = random_new(seed, strlen(seed));
        int a = o * o, i, b, maxdiff;
        digit *sq = latin_generate(o, rs);
        digit *grid = snewn(a, digit), *puzzle = snewn(a, digit);
        int *order = snewn(a, int);

        printf("square\t%d\t%s\t", o, seed);
        print_digits(sq, a);
        printf("\n");

        for (i = 0; i < a; i++)
            order[i] = i;
        shuffle(order, a, sizeof(*order), rs);

        for (b = 0; b < 6; b++) {
            memcpy(puzzle, sq, a);
            if (b < 3) {
                int blanks = (b == 0 ? a / 3 : b == 1 ? a / 2 : 2 * a / 3);
                for (i = 0; i < blanks; i++)
                    puzzle[order[i]] = 0;
            } else {
                for (i = 0; i < a; i++) {
                    memcpy(grid, puzzle, a);
                    grid[order[i]] = 0;
                    if (latin_solver(grid, o, b - 2, 0, 1, 2, 3, 4, solvers,
                                     NULL, NULL, NULL, NULL) <= b - 2)
                        puzzle[order[i]] = 0;
                }
            }
            for (maxdiff = 0; maxdiff <= 4; maxdiff++) {
                int ret;
                memcpy(grid, puzzle, a);
                ret = latin_solver(grid, o, maxdiff, 0, 1, 2, 3, 4,
                                   solvers, NULL, NULL, NULL, NULL);
                printf("solve\t%d\t%s\t%d\t%d\t", o, seed, maxdiff, ret);
                print_digits(puzzle, a);
                printf("\t");
                print_digits(grid, a);
                printf("\n");
            }
        }

        sfree(order);
        sfree(puzzle);
        sfree(grid);
        sfree(sq);
        random_free(rs);
    }
}

static void matchings(const char *seed)
{
    static const int sizes[][2] = {
        {1, 1}, {2, 3}, {3, 2}, {4, 4}, {5, 7}, {7, 5}, {8, 8}, {10, 6}
    };
    int s;

    for (s = 0; s < (int)lenof(sizes); s++) {
        int nl = sizes[s][0], nr = sizes[s][1], L, R, count;
        random_state *rs = random_new(seed, strlen(seed));
        int *adjdata = snewn(nl * nr, int), *adjsizes = snewn(nl, int);
        int **adjlists = snewn(nl, int *);
        int *outl = snewn(nl, int), *witness = snewn(nl + nr, int);
        void *scratch = smalloc(matching_scratch_size(nl, nr));

        for (L = 0; L < nl; L++) {
            adjlists[L] = adjdata + L * nr;
            adjsizes[L] = 0;
            for (R = 0; R < nr; R++)
                if (random_upto(rs, 3) != 0)
                    adjlists[L][adjsizes[L]++] = R;
        }

        count = matching_with_scratch(scratch, nl, nr, adjlists, adjsizes,
                                      NULL, outl, NULL);
        matching_witness(scratch, nl, nr, witness);
        printf("match\t%d\t%d\t%s\t%d\t", nl, nr, seed, count);
        print_list(outl, nl);
        printf("\t");
        print_list(witness, nl + nr);

        count = matching_with_scratch(scratch, nl, nr, adjlists, adjsizes,
                                      rs, outl, NULL);
        printf("\t%d\t", count);
        print_list(outl, nl);
        printf("\n");

        sfree(scratch);
        sfree(witness);
        sfree(outl);
        sfree(adjlists);
        sfree(adjsizes);
        sfree(adjdata);
        random_free(rs);
    }
}

int main(int argc, char **argv)
{
    int i;

    if (argc < 2) {
        fprintf(stderr, "usage: %s <seed> [<seed> ...]\n", argv[0]);
        return 1;
    }
    for (i = 1; i < argc; i++) {
        squares(argv[i]);
        matchings(argv[i]);
    }
    return 0;
}
